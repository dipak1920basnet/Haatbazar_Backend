// src/controllers/event.controller.js
const Event = require('../models/Event');
const Notification = require('../models/Notification');
const calculateDistance = require('../utils/calculateDistance');
const { validationResult } = require('express-validator');

// @desc    Get events with distance filtering
// @route   GET /api/events/list
// @access  Public
const getEvents = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      type,
      status = 'upcoming',
      lat,
      lng,
      radius = 50, // Default radius in km
      startDate,
      endDate
    } = req.query;

    const filter = {};

    if (type) filter.type = type;
    if (status) filter.status = status;

    // Date filtering
    if (startDate || endDate) {
      filter.startDate = {};
      if (startDate) filter.startDate.$gte = new Date(startDate);
      if (endDate) filter.startDate.$lte = new Date(endDate);
    }

    let events = await Event.find(filter)
      .populate('organizer', 'name profileImage')
      .populate('participants.user', 'name')
      .sort('startDate')
      .limit(limit * 1)
      .skip((page - 1) * limit);

    // Calculate distance if coordinates provided
    if (lat && lng) {
      const userLat = parseFloat(lat);
      const userLng = parseFloat(lng);
      const radiusKm = parseFloat(radius);

      events = events.filter(event => {
        const eventLocation = event.location.coordinates;
        const distance = calculateDistance(
          userLat,
          userLng,
          eventLocation[1],
          eventLocation[0]
        );
        event._doc.distance = distance;
        return distance <= radiusKm;
      });

      // Sort by distance
      events.sort((a, b) => a._doc.distance - b._doc.distance);
    }

    // Check if user has joined the event
    if (req.user) {
      events = events.map(event => {
        const hasJoined = event.participants.some(
          participant => participant.user && 
          participant.user._id.toString() === req.user.id
        );
        event._doc.hasJoined = hasJoined;
        return event;
      });
    }

    const total = await Event.countDocuments(filter);

    res.json({
      success: true,
      data: events,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Join an event
// @route   POST /api/events/join
// @access  Private
const joinEvent = async (req, res) => {
  try {
    const { eventId, role = 'visitor', products = [] } = req.body;
    const userId = req.user.id;

    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if event is still open for joining
    if (event.status !== 'upcoming') {
      return res.status(400).json({ message: 'Event is not open for joining' });
    }

    // Check if user has already joined
    const alreadyJoined = event.participants.some(
      participant => participant.user.toString() === userId
    );

    if (alreadyJoined) {
      return res.status(400).json({
        message: 'You have already joined this event'
      });
    }

    // Check participant limit
    if (event.maxParticipants && event.participants.length >= event.maxParticipants) {
      return res.status(400).json({
        message: 'Event has reached maximum participants'
      });
    }

    // Add user to participants
    event.participants.push({
      user: userId,
      role,
      products,
      joinedAt: new Date()
    });

    await event.save();

    // Create notification for user
    await Notification.create({
      user: userId,
      type: 'event_reminder',
      title: 'Event Joined Successfully',
      message: `You have joined "${event.name}"`,
      data: {
        eventId: event._id,
        eventName: event.name,
        startDate: event.startDate,
        location: event.location.address
      }
    });

    // Notify organizer if user is a farmer
    if (role === 'farmer') {
      await Notification.create({
        user: event.organizer,
        type: 'system',
        title: 'New Farmer Joined Event',
        message: `${req.user.name} has joined your event "${event.name}" as a farmer`,
        data: {
          eventId: event._id,
          farmerId: userId,
          farmerName: req.user.name
        }
      });
    }

    res.json({
      success: true,
      message: 'Successfully joined event',
      data: {
        event,
        participantCount: event.participants.length
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Create an event
// @route   POST /api/events/create
// @access  Private (Admin/Farmer)
const createEvent = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      name,
      description,
      type,
      startDate,
      endDate,
      location,
      maxParticipants,
      entryFee,
      rules,
      facilities,
      tags
    } = req.body;

    const event = await Event.create({
      name,
      description,
      organizer: req.user.id,
      type,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      location: {
        type: 'Point',
        coordinates: [location.lng, location.lat],
        address: location.address,
        venueName: location.venueName
      },
      maxParticipants,
      entryFee: entryFee || 0,
      rules: rules || [],
      facilities: facilities || [],
      tags: tags || [],
      status: 'upcoming'
    });

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: event
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// @desc    Get event by ID
// @route   GET /api/events/:id
// @access  Public
const getEventById = async (req, res) => {
  try {
    const { id } = req.params;

    const event = await Event.findById(id)
      .populate('organizer', 'name profileImage phone')
      .populate('participants.user', 'name profileImage role')
      .populate('participants.products', 'name images pricePerKg');

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if user has joined
    if (req.user) {
      const hasJoined = event.participants.some(
        participant => participant.user && 
        participant.user._id.toString() === req.user.id
      );
      event._doc.hasJoined = hasJoined;
    }

    res.json({
      success: true,
      data: event
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server Error' });
  }
};

module.exports = {
  getEvents,
  joinEvent,
  createEvent,
  getEventById
};